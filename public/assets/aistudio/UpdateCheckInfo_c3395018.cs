using System;
using System.ComponentModel;
using System.Deployment.Application;
using System.Net.NetworkInformation;
using System.Windows.Forms;

namespace STM8Burn;

public class UpdateCheckInfo
{
	private FileUnzip fu = new FileUnzip();

	private int cnt;

	public static bool IsNetworkAvailable()
	{
		NetworkInterface[] allNetworkInterfaces = NetworkInterface.GetAllNetworkInterfaces();
		NetworkInterface[] array = allNetworkInterfaces;
		foreach (NetworkInterface networkInterface in array)
		{
			if (networkInterface.OperationalStatus == OperationalStatus.Up)
			{
				return true;
			}
		}
		return false;
	}

	public void InstallUpdateSyncWithInfo()
	{
		//IL_005c: Unknown result type (might be due to invalid IL or missing references)
		//IL_0062: Invalid comparison between Unknown and I4
		//IL_0085: Unknown result type (might be due to invalid IL or missing references)
		//IL_008f: Expected Obj, but got Unknown
		//IL_00ae: Unknown result type (might be due to invalid IL or missing references)
		if (!IsNetworkAvailable() || !ApplicationDeployment.IsNetworkDeployed)
		{
			return;
		}
		ApplicationDeployment currentDeployment = ApplicationDeployment.CurrentDeployment;
		bool flag = false;
		((Control)fu).Show();
		fu.InfoShow("正在检测更新...", 0);
		try
		{
			if (currentDeployment.CheckForUpdate() && (int)MessageBox.Show("检测到有新的版本可以进行更新,现在需要更新吗?", "选择是否要进行更新", (MessageBoxButtons)4, (MessageBoxIcon)64) == 6)
			{
				fu.InfoShow("正在更新中...\r\n", 0);
				currentDeployment.DownloadFileGroupProgressChanged += ThisDeployment_UpdateProgressChanged;
				currentDeployment.Update();
				fu.InfoShow("更新完成...\r\n", 0);
				MessageBox.Show("更新完毕,将要重启程序!");
				Application.Restart();
				flag = true;
			}
		}
		catch (Exception ex)
		{
			Console.WriteLine("Error checking for updates: " + ex.Message);
		}
		if (!flag)
		{
			Console.WriteLine("Update check timed out or no update available.");
		}
		((Form)fu).Close();
		((Component)(object)fu).Dispose();
	}

	private void ThisDeployment_UpdateProgressChanged(object sender, DeploymentProgressChangedEventArgs e)
	{
		cnt++;
		fu.InfoShow("下载中..." + cnt + "%\r\n", 0);
	}
}
