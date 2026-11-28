using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

namespace STM8Burn;

internal class EsBurn : MainForm
{
	public string devicename;

	public static string xml_path = "D:\\Code\\东软烧录\\ES8H0384FLLP.xml";

	private const string EsResRoot = "C:\\Ccs_base_test\\ES\\res";

	private const string EsTempProject = "C:\\Ccs_base_test\\ESburn.xml";

	public static bool ProTiming = false;

	private MainForm _mainForm;

	public static int GetConfigByteCheckSUm(string ConfigByte)
	{
		byte b = Convert.ToByte(ConfigByte.Substring(0, 2), 16);
		byte b2 = Convert.ToByte(ConfigByte.Substring(2, 2), 16);
		byte b3 = Convert.ToByte(ConfigByte.Substring(16, 2), 16);
		byte b4 = Convert.ToByte(ConfigByte.Substring(18, 2), 16);
		byte b5 = Convert.ToByte(ConfigByte.Substring(64, 2), 16);
		byte b6 = Convert.ToByte(ConfigByte.Substring(66, 2), 16);
		byte b7 = Convert.ToByte(ConfigByte.Substring(96, 2), 16);
		byte b8 = Convert.ToByte(ConfigByte.Substring(98, 2), 16);
		byte b9 = Convert.ToByte(ConfigByte.Substring(128, 2), 16);
		byte b10 = Convert.ToByte(ConfigByte.Substring(130, 2), 16);
		return b + b2 + b3 + b4 + b5 + b6 + b7 + b8 + b9 + b10;
	}

	public static void GetConfigStartAddr(string ConfigByte, ref int startAddr, ref int endAddr)
	{
		byte b = Convert.ToByte(ConfigByte.Substring(128, 2), 16);
		byte b2 = Convert.ToByte(ConfigByte.Substring(130, 2), 16);
		byte b3 = Convert.ToByte(ConfigByte.Substring(132, 2), 16);
		byte b4 = Convert.ToByte(ConfigByte.Substring(134, 2), 16);
		int num = ((b | b2) >> 1) & 0xFF;
		int num2 = (((b3 << 8) | b4) >> 9) & 0xFF;
		startAddr = num * 4 * 512;
		endAddr = (num2 * 4 + 3) * 512;
	}

	public static byte[] ConvertHexFileToByteArray(string hexFileContent)
	{
		Dictionary<int, byte> dictionary = new Dictionary<int, byte>();
		string[] array = hexFileContent.Split(new char[2] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
		int num = 0;
		int num2 = 0;
		int num3 = 0;
		string[] array2 = array;
		foreach (string text in array2)
		{
			if (string.IsNullOrWhiteSpace(text) || !text.StartsWith(":"))
			{
				continue;
			}
			try
			{
				string hex = text.Substring(1);
				byte[] array3 = HexStringToByteArray(hex);
				int num4 = array3[0];
				int num5 = (array3[1] << 8) | array3[2];
				switch ((int)array3[3])
				{
				case 0:
				{
					int num6 = num2 + num + num5;
					for (int k = 0; k < num4; k++)
					{
						dictionary[num6 + k] = array3[4 + k];
						if (num6 + k > num3)
						{
							num3 = num6 + k;
						}
					}
					break;
				}
				case 1:
				{
					byte[] array4 = new byte[num3 + 1];
					for (int j = 0; j < array4.Length; j++)
					{
						array4[j] = (dictionary.TryGetValue(j, out var value) ? value : byte.MaxValue);
					}
					return array4;
				}
				case 2:
					num = ((array3[4] << 8) | array3[5]) << 4;
					num2 = 0;
					break;
				case 4:
					num2 = ((array3[4] << 8) | array3[5]) << 16;
					num = 0;
					break;
				case 3:
					break;
				}
			}
			catch (Exception ex)
			{
				Console.WriteLine("解析 HEX 文件行时出错: " + text);
				Console.WriteLine("错误信息: " + ex.Message);
			}
		}
		byte[] array5 = new byte[num3 + 1];
		for (int l = 0; l < array5.Length; l++)
		{
			array5[l] = (dictionary.TryGetValue(l, out var value2) ? value2 : byte.MaxValue);
		}
		return array5;
	}

	public static string ReadXmlFileToString(string filePath)
	{
		try
		{
			return File.ReadAllText(filePath);
		}
		catch (FileNotFoundException)
		{
			Console.WriteLine("错误：找不到文件 '" + filePath + "'");
			return null;
		}
		catch (DirectoryNotFoundException)
		{
			Console.WriteLine("错误：找不到目录 '" + filePath + "'");
			return null;
		}
		catch (IOException ex3)
		{
			Console.WriteLine("IO 错误：" + ex3.Message);
			return null;
		}
		catch (UnauthorizedAccessException)
		{
			Console.WriteLine("权限错误：无法访问文件 '" + filePath + "'");
			return null;
		}
		catch (Exception ex5)
		{
			Console.WriteLine("读取文件时发生错误：" + ex5.Message);
			return null;
		}
	}

	private static byte[] HexStringToByteArray(string hex)
	{
		int length = hex.Length;
		byte[] array = new byte[length / 2];
		for (int i = 0; i < length; i += 2)
		{
			array[i / 2] = Convert.ToByte(hex.Substring(i, 2), 16);
		}
		return array;
	}

	public static string ExtractProgramData(string path, string value)
	{
		string pattern = "<" + value + ">(.*?)</" + value + ">";
		Regex regex = new Regex(pattern, RegexOptions.Singleline);
		string input = ReadXmlFileToString(path);
		Match match = regex.Match(input);
		if (match.Success)
		{
			return match.Groups[1].Value.Trim();
		}
		return string.Empty;
	}

	public static int[] EsGetXmlCheckSum(string path, int Type_Flag)
	{
		int[] array = new int[4];
		byte[] array2 = ConvertHexFileToByteArray(ExtractProgramData(path, "programData"));
		string configByte = ExtractProgramData(path, "optionString");
		int configByteCheckSUm = GetConfigByteCheckSUm(configByte);
		int startAddr = 0;
		int endAddr = 0;
		GetConfigStartAddr(configByte, ref startAddr, ref endAddr);
		if (Type_Flag == 0)
		{
			for (int i = 0; i < array2.Length; i++)
			{
				array[0] += array2[i];
			}
			for (int j = array2.Length; j < 262144; j++)
			{
				array[0] += 255;
			}
			if (array2.Length < startAddr)
			{
				for (int k = 0; k < array2.Length; k++)
				{
					array[1] += array2[k];
				}
				for (int l = array2.Length; l < startAddr; l++)
				{
					array[1] += 255;
				}
				for (int m = 122879; m < 262144; m++)
				{
					array[1] += 255;
				}
			}
			else if (array2.Length >= 122880 && array2.Length < 262144)
			{
				for (int n = 0; n < startAddr; n++)
				{
					array[1] += array2[n];
				}
				for (int num = 122879; num < array2.Length; num++)
				{
					array[1] += array2[num];
				}
				for (int num2 = array2.Length; num2 < 262144; num2++)
				{
					array[1] += 255;
				}
			}
			else if (array2.Length >= startAddr && array2.Length <= 122880)
			{
				for (int num3 = 0; num3 < startAddr; num3++)
				{
					array[1] += array2[num3];
				}
				for (int num4 = 122879; num4 < 262144; num4++)
				{
					array[1] += 255;
				}
			}
			if (array2.Length > startAddr && array2.Length <= 122880)
			{
				if (array2.Length - startAddr == 256)
				{
					for (int num5 = startAddr; num5 < 122879; num5++)
					{
						array[2] += array2[num5];
					}
				}
				else if (array2.Length - startAddr > 256)
				{
					for (int num6 = startAddr; num6 < 122879 && num6 < array2.Length; num6++)
					{
						array[2] += array2[num6];
					}
				}
				else if (array2.Length - startAddr < 256)
				{
					for (int num7 = startAddr; num7 < array2.Length; num7++)
					{
						array[2] += array2[num7];
					}
					for (int num8 = array2.Length; num8 < 122879; num8++)
					{
						array[2] += 255;
					}
				}
			}
			else
			{
				for (int num9 = startAddr; num9 < 122879; num9++)
				{
					array[2] += 255;
				}
			}
			array[3] = array[1] + 65280 + configByteCheckSUm;
			array[0] += configByteCheckSUm;
			return array;
		}
		int num10 = 65536;
		int num11 = 64512;
		int num12 = 64768;
		for (int num13 = 0; num13 < array2.Length && num13 < num10; num13++)
		{
			array[0] += array2[num13];
		}
		for (int num14 = array2.Length; num14 < num10; num14++)
		{
			array[0] += 255;
		}
		if (array2.Length < num11)
		{
			for (int num15 = 0; num15 < array2.Length; num15++)
			{
				array[1] += array2[num15];
			}
			for (int num16 = array2.Length; num16 < num11; num16++)
			{
				array[1] += 255;
			}
			for (int num17 = num12; num17 < num10; num17++)
			{
				array[1] += 255;
			}
		}
		else if (array2.Length >= num11 + 2048 && array2.Length < num10)
		{
			for (int num18 = 0; num18 < num11; num18++)
			{
				array[1] += array2[num18];
			}
			for (int num19 = num12; num19 < array2.Length; num19++)
			{
				array[1] += array2[num19];
			}
			for (int num20 = array2.Length; num20 < num10; num20++)
			{
				array[1] += 255;
			}
		}
		else if (array2.Length >= num11 && array2.Length <= num11 + 2048)
		{
			for (int num21 = 0; num21 < num11; num21++)
			{
				array[1] += array2[num21];
			}
			for (int num22 = num12; num22 < num10; num22++)
			{
				array[1] += 255;
			}
			if (Type_Flag == 1)
			{
				array[1] -= 510;
				array[1] += configByteCheckSUm;
			}
		}
		if (array2.Length > num11 && array2.Length <= num11 + 2048)
		{
			int num23 = Math.Min(array2.Length, num12);
			for (int num24 = num11; num24 < num23; num24++)
			{
				array[2] += array2[num24];
			}
			for (int num25 = num23; num25 < num12; num25++)
			{
				array[2] += 255;
			}
		}
		else
		{
			for (int num26 = num11; num26 < num12; num26++)
			{
				array[2] += 255;
			}
		}
		array[3] = array[1] + 65280 + configByteCheckSUm;
		array[0] += configByteCheckSUm;
		return array;
	}

	public EsBurn(MainForm form)
	{
		_mainForm = form;
	}

	public void Burn()
	{
		BurnProcess();
	}

	public void Read(string Chiptype)
	{
		ReadProcess(Chiptype);
	}

	private static string GetCliPath()
	{
		string[] array = new string[3]
		{
			Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "ES\\esburnercli.exe"),
			Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..\\..\\..\\ES\\esburnercli.exe"),
			"C:\\Ccs_base_test\\ES\\esburnercli.exe"
		};
		string[] array2 = array;
		foreach (string path in array2)
		{
			try
			{
				string fullPath = Path.GetFullPath(path);
				if (File.Exists(fullPath))
				{
					return fullPath;
				}
			}
			catch
			{
			}
		}
		return null;
	}

	private void CmdProcess_Exited(object sender, EventArgs e)
	{
		try
		{
			if (File.Exists("C:\\Ccs_base_test\\ESburn.xml"))
			{
				File.Delete("C:\\Ccs_base_test\\ESburn.xml");
			}
		}
		catch
		{
		}
	}

	private void BurnProcess()
	{
		//IL_002a: Unknown result type (might be due to invalid IL or missing references)
		//IL_0034: Expected Obj, but got Unknown
		//IL_0067: Unknown result type (might be due to invalid IL or missing references)
		//IL_0071: Expected Obj, but got Unknown
		string cliPath = GetCliPath();
		if (cliPath == null)
		{
			((Control)_mainForm).Invoke((Delegate)(MethodInvoker)(() =>
			{
				_mainForm.FormMessgboxShowText("未找到 esburnercli.exe，请确认 ES 文件夹已随程序部署\r\nesburnercli.exe not found, please ensure the ES folder is deployed with the program\r\n");
			}));
			return;
		}
		if (string.IsNullOrEmpty(xml_path) || !File.Exists(xml_path))
		{
			((Control)_mainForm).Invoke((Delegate)(MethodInvoker)(() =>
			{
				_mainForm.FormMessgboxShowText("烧录工程文件不存在: " + xml_path + "\r\nBurn project file not found\r\n");
			}));
			return;
		}
		string exePath = cliPath;
		string filePath = PrepareBurnProject(xml_path);
		Thread thread = new Thread(() =>
		{
			RunCli(exePath, filePath);
		});
		thread.IsBackground = true;
		thread.Start();
	}

	private static string PrepareBurnProject(string srcPath)
	{
		if (!ProTiming)
		{
			return srcPath;
		}
		try
		{
			string text = File.ReadAllText(srcPath);
			string text2 = text.Replace("<chip>ES8H0384FLLP</chip>", "<chip>ES8H0384FLLP-M</chip>");
			if (text2 == text)
			{
				return srcPath;
			}
			File.WriteAllText("C:\\Ccs_base_test\\ESburn.xml", text2);
			return "C:\\Ccs_base_test\\ESburn.xml";
		}
		catch
		{
			return srcPath;
		}
	}

	private void ReadProcess(string ChipType)
	{
		//IL_0031: Unknown result type (might be due to invalid IL or missing references)
		//IL_003b: Expected Obj, but got Unknown
		string cliPath = GetCliPath();
		if (cliPath == null)
		{
			((Control)_mainForm).Invoke((Delegate)(MethodInvoker)(() =>
			{
				_mainForm.FormMessgboxShowText("未找到 esburnercli.exe，请确认 ES 文件夹已随程序部署\r\nesburnercli.exe not found, please ensure the ES folder is deployed with the program\r\n");
			}));
			return;
		}
		string exePath = cliPath;
		Thread thread = new Thread(() =>
		{
			RunRead(exePath, ChipType);
		});
		thread.IsBackground = true;
		thread.Start();
	}

	private void RunCli(string cliPath, string filePath)
	{
		//IL_01f7: Unknown result type (might be due to invalid IL or missing references)
		//IL_0201: Expected Obj, but got Unknown
		//IL_00d4: Unknown result type (might be due to invalid IL or missing references)
		//IL_00de: Expected Obj, but got Unknown
		bool success = false;
		string errorMsg = null;
		string checksumstr = "";
		try
		{
			using Process process = new Process();
			process.StartInfo.FileName = cliPath;
			process.StartInfo.Arguments = "--file_path \"" + filePath + "\" --resroot \"C:\\Ccs_base_test\\ES\\res\" --verify_readback";
			process.StartInfo.UseShellExecute = false;
			process.StartInfo.CreateNoWindow = true;
			process.StartInfo.RedirectStandardOutput = true;
			process.EnableRaisingEvents = true;
			process.Exited += CmdProcess_Exited;
			process.Start();
			StreamReader standardOutput = process.StandardOutput;
			string text;
			while ((text = standardOutput.ReadLine()) != null)
			{
				string captured = text;
				try
				{
					((Control)_mainForm).Invoke((Delegate)(MethodInvoker)(() =>
					{
						_mainForm.AppendTextBox1Text(captured + "\r\n");
					}));
				}
				catch (Exception)
				{
				}
				if (captured.StartsWith("ERROR:"))
				{
					errorMsg = captured;
				}
				else if (captured.StartsWith("RESULT:OK"))
				{
					success = true;
				}
				else if (captured.StartsWith("CHECKSUM:"))
				{
					checksumstr = checksumstr + "\n\r" + captured.Substring(9);
				}
			}
			process.WaitForExit();
			if (process.ExitCode != 0)
			{
				success = false;
			}
		}
		catch (Exception ex2)
		{
			errorMsg = "Exception: " + ex2.Message;
		}
		try
		{
			((Control)_mainForm).Invoke((Delegate)(MethodInvoker)(() =>
			{
				if (success)
				{
					_mainForm.AppendTextBox1Text("烧录成功\r\nBurn succeeded\r\n");
					_mainForm.FormMessgboxShowText("烧录成功" + checksumstr + "\r\nBurn succeeded\r\n");
				}
				else
				{
					string text2 = errorMsg ?? "exit code != 0";
					_mainForm.AppendTextBox1Text("烧录失败: " + text2 + "\r\nBurn failed\r\n");
					_mainForm.FormMessgboxShowText("烧录失败: " + text2 + "\r\nBurn failed\r\n");
				}
			}));
		}
		catch (Exception)
		{
		}
	}

	private void RunRead(string cliPath, string ChipType)
	{
		//IL_01f7: Unknown result type (might be due to invalid IL or missing references)
		//IL_0201: Expected Obj, but got Unknown
		//IL_00d4: Unknown result type (might be due to invalid IL or missing references)
		//IL_00de: Expected Obj, but got Unknown
		bool success = false;
		string errorMsg = null;
		string checksumstr = "";
		try
		{
			using Process process = new Process();
			process.StartInfo.FileName = cliPath;
			process.StartInfo.Arguments = " --chipname " + ChipType + " --verify_only --resroot \"C:\\Ccs_base_test\\ES\\res\"";
			process.StartInfo.UseShellExecute = false;
			process.StartInfo.CreateNoWindow = true;
			process.StartInfo.RedirectStandardOutput = true;
			process.EnableRaisingEvents = true;
			process.Exited += CmdProcess_Exited;
			process.Start();
			StreamReader standardOutput = process.StandardOutput;
			string text;
			while ((text = standardOutput.ReadLine()) != null)
			{
				string captured = text;
				try
				{
					((Control)_mainForm).Invoke((Delegate)(MethodInvoker)(() =>
					{
						_mainForm.AppendTextBox1Text(captured + "\r\n");
					}));
				}
				catch (Exception)
				{
				}
				if (captured.StartsWith("ERROR:"))
				{
					errorMsg = captured;
				}
				else if (captured.StartsWith("RESULT:OK"))
				{
					success = true;
				}
				else if (captured.StartsWith("CHECKSUM:"))
				{
					checksumstr = checksumstr + "\n\r" + captured.Substring(9);
				}
			}
			process.WaitForExit();
			if (process.ExitCode != 0)
			{
				success = false;
			}
		}
		catch (Exception ex2)
		{
			errorMsg = "Exception: " + ex2.Message;
		}
		try
		{
			((Control)_mainForm).Invoke((Delegate)(MethodInvoker)(() =>
			{
				if (success)
				{
					_mainForm.AppendTextBox1Text("读取成功\r\nRead succeeded\r\n");
					_mainForm.FormMessgboxShowText("读取成功" + checksumstr + "\r\nRead succeeded\r\n");
				}
				else
				{
					string text2 = errorMsg ?? "exit code != 0";
					_mainForm.AppendTextBox1Text("读取失败: " + text2 + "\r\nRead failed\r\n");
					_mainForm.FormMessgboxShowText("读取失败: " + text2 + "\r\nRead failed\r\n");
				}
			}));
		}
		catch (Exception)
		{
		}
	}
}
