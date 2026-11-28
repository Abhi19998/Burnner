using System;
using System.IO;
using System.Security.Cryptography;

namespace STM8Burn;

public class AbsoluteFile
{
	public string ErrorString = string.Empty;

	public event EventHandler FinishDeleteFileEvent = null;

	public event EventHandler FinishDeleteFolderEvent = null;

	public event EventHandler DeleteErrorEvent = null;

	public void DoAbsoluteDeleteFile(object filePath)
	{
		try
		{
			string text = filePath.ToString();
			if (!string.IsNullOrEmpty(text) && File.Exists(text))
			{
				File.SetAttributes(text, FileAttributes.Normal);
				double num = Math.Ceiling((double)new FileInfo(text).Length / 512.0);
				byte[] array = new byte[512];
				RNGCryptoServiceProvider rNGCryptoServiceProvider = new RNGCryptoServiceProvider();
				FileStream fileStream = new FileStream(text, FileMode.Open);
				fileStream.Position = 0L;
				int num2 = 0;
				while ((double)num2 < num)
				{
					rNGCryptoServiceProvider.GetBytes(array);
					fileStream.Write(array, 0, array.Length);
					num2++;
					num2++;
				}
				fileStream.SetLength(0L);
				fileStream.Close();
				DateTime dateTime = new DateTime(2049, 1, 1, 0, 0, 0);
				File.SetCreationTime(text, dateTime);
				File.SetLastAccessTime(text, dateTime);
				File.SetLastWriteTime(text, dateTime);
				File.Delete(text);
				WipeDone();
			}
		}
		catch (Exception e)
		{
			WipeError(e);
		}
	}

	public void DoDeleteFolder(object folder)
	{
		string text = folder.ToString();
		if (string.IsNullOrEmpty(text))
		{
			return;
		}
		DirectoryInfo directoryInfo = new DirectoryInfo(text);
		FileSystemInfo[] fileSystemInfos = directoryInfo.GetFileSystemInfos();
		if (fileSystemInfos == null || fileSystemInfos.Length == 0)
		{
			directoryInfo.Delete();
		}
		else
		{
			FileSystemInfo[] array = fileSystemInfos;
			foreach (FileSystemInfo fileSystemInfo in array)
			{
				if (fileSystemInfo is FileInfo)
				{
					DoAbsoluteDeleteFile(fileSystemInfo.FullName);
				}
				else
				{
					DoDeleteFolder(fileSystemInfo.FullName);
				}
			}
		}
		if (FinishDeleteFolderEvent != null)
		{
			FinishDeleteFolderEvent(this, null);
		}
	}

	private void WipeError(Exception e)
	{
		if (DeleteErrorEvent != null)
		{
			ErrorString = e.Message;
			DeleteErrorEvent(this, null);
		}
	}

	private void WipeDone()
	{
		if (FinishDeleteFileEvent != null)
		{
			FinishDeleteFileEvent(this, null);
		}
	}
}
